using Movie.Domain.Models.Common;
using Movie.Domain.Models.Identity;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Movie.Domain.Models.Content
{
    public class FilmWatchlist : BaseEntity
    {
        public Guid UserId { get; set; }
        public AppUser User { get; set; } = null!;

        public Guid FilmId { get; set; }
        public Film Film { get; set; } = null!;
    }
    //public class CustomList : BaseEntity
    //{
    //    public Guid UserId { get; set; }
    //    public AppUser User { get; set; } = null!;
    //    public string Name { get; set; }
    //    public bool Private { get; set; }
    //    public ICollection<CustomListMovie> Movies { get; set; } =[];


    //}
    //public class CustomListMovie : BaseEntity
    //{
    //    public Guid CustomListId { get; set; }
    //    public CustomList CustomList { get; set; }
    //    public Guid? FilmId { get; set; }
    //    public Film? Film { get; set; }
    //    public Guid? SeriesId { get; set; }
    //    public Series? Series { get; set; }

       

    //}
}
